"""
Unit tests for ocr_service. Engines are mocked except in the RapidOCR smoke
test, which runs the real model when rapidocr_onnxruntime is installed.
"""
import io
from unittest.mock import patch

import pytest
from PIL import Image, ImageDraw, ImageFont

from app.services import ocr_service as ocr
from app.services.ocr_service import Box, Reading


def _jpeg_bytes(size=(80, 24), color=(255, 255, 255), exif=None) -> bytes:
    buf = io.BytesIO()
    kwargs = {"exif": exif} if exif is not None else {}
    Image.new("RGB", size, color).save(buf, format="JPEG", **kwargs)
    return buf.getvalue()


def _reading(text, conf=0.9, height=0.5, edge=False) -> Reading:
    return Reading(text=text, conf=conf, height=height, touches_edge=edge)


# ── Text cleaning ─────────────────────────────────────────────────────────────

class TestCleanText:
    def test_uppercases_and_collapses_spaces(self):
        assert ocr.clean_text("  nord   008 ") == "NORD 008"

    def test_tightens_separators(self):
        assert ocr.clean_text("FL5 - 5163") == "FL5-5163"
        assert ocr.clean_text("ABC / 12") == "ABC/12"

    def test_drops_foreign_and_control_characters(self):
        assert ocr.clean_text("TRU123\x0c") == "TRU123"
        assert ocr.clean_text("TRU·123中") == "TRU 123"

    def test_strips_dangling_separators(self):
        assert ocr.clean_text("-ABC12.") == "ABC12"
        assert ocr.clean_text(" - ") == ""


class TestFixLookalikes:
    @pytest.mark.parametrize("raw, fixed", [
        ("AUS1O7", "AUS107"),     # O between digits
        ("TRU 2I5", "TRU 215"),   # I between digits
        ("EV0C 416", "EVOC 416"), # 0 between letters
        ("CK0A0494", "CKOA0494"),
    ])
    def test_fixes_characters_inside_runs(self, raw, fixed):
        assert ocr.fix_lookalikes(raw) == fixed

    @pytest.mark.parametrize("text", ["COVQ28L", "K7-001", "AG8-3395", "TRU123", "SHVL 804"])
    def test_leaves_run_edges_alone(self, text):
        assert ocr.fix_lookalikes(text) == text


class TestShapeScore:
    def test_catalog_numbers_score_highest(self):
        assert ocr.shape_score("TRU 123") > ocr.shape_score("QUANTIC")
        assert ocr.shape_score("K7-001") > ocr.shape_score("123")
        assert ocr.shape_score("TRU 123") > ocr.shape_score("X")

    def test_words_beat_lone_characters(self):
        assert ocr.shape_score("QUANTIC") > ocr.shape_score("A")


# ── Line assembly ─────────────────────────────────────────────────────────────

class TestLines:
    def test_boxes_on_one_line_are_joined_left_to_right(self):
        boxes = [Box("5163", 0.9, 120, 10, 200, 50), Box("FL5-", 0.9, 0, 12, 100, 52)]
        lines = ocr.assemble_lines(boxes)
        assert len(lines) == 1
        assert ocr.clean_text(ocr.join_line(lines[0])) == "FL5-5163"

    def test_visible_gap_becomes_a_space(self):
        line = [Box("SHVL", 0.9, 0, 0, 100, 40), Box("804", 0.9, 130, 0, 200, 40)]
        assert ocr.join_line(line) == "SHVL 804"

    def test_overlapping_boxes_do_not_repeat_the_shared_character(self):
        line = [Box("SZY", 0.9, 0, 0, 100, 40), Box("Y41", 0.9, 90, 0, 180, 40)]
        assert ocr.join_line(line) == "SZY41"

    def test_separate_lines_stay_separate(self):
        boxes = [Box("SIDE A", 0.9, 0, 0, 100, 20), Box("TRU123", 0.9, 0, 40, 200, 90)]
        assert len(ocr.assemble_lines(boxes)) == 2

    def test_readings_include_the_line_and_its_parts(self):
        boxes = [Box("FL5-", 0.8, 0, 20, 100, 60), Box("5163", 0.9, 110, 20, 200, 60)]
        texts = {r.text for r in ocr.readings_from_boxes(boxes, image_height=100)}
        assert texts == {"FL5-5163", "FL5", "5163"}

    def test_reading_records_relative_height_and_edge_contact(self):
        (r,) = ocr.readings_from_boxes([Box("ABC1", 0.9, 0, 0, 50, 30)], image_height=100)
        assert r.height == pytest.approx(0.3)
        assert r.touches_edge is True


# ── Ranking ───────────────────────────────────────────────────────────────────

class TestRankReadings:
    def test_empty_input(self):
        assert ocr.rank_readings([]) == []
        assert ocr.rank_readings([[], []]) == []

    def test_agreement_between_variants_wins(self):
        per_variant = [[_reading("TRU123", 0.8)], [_reading("TRU123", 0.8)],
                       [_reading("TRV123", 0.9)]]
        assert ocr.rank_readings(per_variant)[0].text == "TRU123"

    def test_separators_do_not_split_votes(self):
        per_variant = [[_reading("TRU 123")], [_reading("TRU-123")], [_reading("TRU 123")]]
        blocks = ocr.rank_readings(per_variant)
        assert len(blocks) == 1
        assert blocks[0].text == "TRU 123"

    def test_large_text_beats_small_clutter(self):
        per_variant = [[_reading("SIDE A 33", 0.95, height=0.12), _reading("TRU123", 0.85, height=0.5)]]
        assert ocr.rank_readings(per_variant)[0].text == "TRU123"

    def test_text_cut_by_the_frame_is_demoted(self):
        per_variant = [[_reading("ABC12", 0.9, edge=True), _reading("XYZ34", 0.8)]]
        assert ocr.rank_readings(per_variant)[0].text == "XYZ34"

    def test_truncated_reading_loses_to_the_full_one(self):
        per_variant = [[_reading("AT6-7", 0.9)], [_reading("AT6-77", 0.85)]]
        assert ocr.rank_readings(per_variant)[0].text == "AT6-77"

    def test_returns_at_most_the_limit_with_confidences(self):
        per_variant = [[_reading(f"AB{i}{i}", 0.5 + i / 20) for i in range(8)]]
        blocks = ocr.rank_readings(per_variant, limit=3)
        assert len(blocks) == 3
        assert all(0 <= b.confidence <= 1 for b in blocks)
        assert blocks[0].confidence >= blocks[1].confidence >= blocks[2].confidence


# ── Image loading ─────────────────────────────────────────────────────────────

class TestLoadImage:
    def test_undecodable_bytes_raise_invalid_image_error(self):
        with pytest.raises(ocr.InvalidImageError):
            ocr.load_image(b"not an image")

    def test_exif_orientation_is_applied(self):
        exif = Image.Exif()
        exif[0x0112] = 6  # rotate 90° CW to display
        image = ocr.load_image(_jpeg_bytes(size=(40, 10), exif=exif))
        assert image.size == (10, 40)

    def test_large_images_are_capped(self):
        image = ocr.load_image(_jpeg_bytes(size=(4000, 1000)))
        assert max(image.size) == ocr.MAX_SIDE
        assert image.mode == "RGB"

    def test_extract_text_rejects_undecodable_bytes(self):
        with pytest.raises(ocr.InvalidImageError):
            ocr.extract_text(b"nope")


# ── Engine selection and engines ──────────────────────────────────────────────

class TestEngines:
    def test_auto_uses_rapidocr_when_installed(self):
        with patch.object(ocr.settings, "ocr_engine", "auto"), \
             patch.object(ocr, "rapidocr_available", return_value=True):
            assert ocr._engines() == ["rapidocr"]

    def test_auto_falls_back_to_tesseract(self):
        with patch.object(ocr.settings, "ocr_engine", "auto"), \
             patch.object(ocr, "rapidocr_available", return_value=False):
            assert ocr._engines() == ["tesseract"]

    def test_explicit_choices(self):
        for choice, expected in [("tesseract", ["tesseract"]), ("rapidocr", ["rapidocr"]),
                                 ("both", ["rapidocr", "tesseract"])]:
            with patch.object(ocr.settings, "ocr_engine", choice):
                assert ocr._engines() == expected

    def test_extract_text_ranks_engine_readings(self):
        readings = [[_reading("TRU123")], [_reading("TRU123")], [_reading("TRV123", 0.6)]]
        with patch.object(ocr, "_engines", return_value=["rapidocr"]), \
             patch.object(ocr, "read_with_rapidocr", return_value=readings) as read:
            blocks = ocr.extract_text(_jpeg_bytes())
        assert [b.text for b in blocks] == ["TRU123", "TRV123"]
        assert read.call_args.args[0].mode == "RGB"

    def test_tesseract_path_reads_image_to_data(self):
        data = {"text": ["NORD-008"], "conf": ["91"], "left": [20], "top": [60],
                "width": [300], "height": [100]}
        with patch.object(ocr, "_engines", return_value=["tesseract"]), \
             patch.object(ocr.pytesseract, "image_to_data", return_value=data) as itd:
            blocks = ocr.extract_text(_jpeg_bytes(size=(400, 120)))
        assert blocks[0].text == "NORD-008"
        # grey, binarised and inverted variants × single-line and sparse modes
        assert itd.call_count == 6

    def test_tesseract_ignores_empty_and_negative_confidence_words(self):
        data = {"text": ["", "  ", "ABC1"], "conf": ["-1", "50", "80"], "left": [0, 0, 10],
                "top": [0, 0, 60], "width": [0, 5, 100], "height": [0, 5, 100]}
        with patch.object(ocr.pytesseract, "image_to_data", return_value=data):
            boxes = ocr._tesseract_boxes(Image.new("L", (200, 220), 255), 7)
        assert [b.text for b in boxes] == ["ABC1"]
        assert boxes[0].conf == pytest.approx(0.8)

    def test_missing_tesseract_raises_runtime_error(self):
        with patch.object(ocr, "_engines", return_value=["tesseract"]), \
             patch.object(ocr.pytesseract, "image_to_data",
                          side_effect=ocr.pytesseract.TesseractNotFoundError()):
            with pytest.raises(RuntimeError, match="Tesseract executable not found"):
                ocr.extract_text(_jpeg_bytes())

    def test_tesseract_variants_include_both_polarities(self):
        gray, binary, inverted = ocr.tesseract_variants(Image.new("RGB", (300, 90), (200, 30, 30)))
        assert gray.mode == "L"
        assert binary.size == inverted.size
        centre = (binary.width // 2, binary.height // 2)
        assert binary.getpixel(centre) != inverted.getpixel(centre)

    def test_otsu_threshold_splits_two_levels(self):
        img = Image.new("L", (100, 10), 40)
        img.paste(220, (50, 0, 100, 10))
        assert 40 <= ocr._otsu_threshold(img) < 220


@pytest.mark.skipif(not ocr.rapidocr_available(), reason="rapidocr_onnxruntime not installed")
def test_rapidocr_reads_a_rendered_catalog_number():
    """End to end with the real model: dark text on a busy, coloured background."""
    img = Image.new("RGB", (900, 260), (40, 90, 160))
    draw = ImageDraw.Draw(img)
    for x in range(-260, 900, 18):
        draw.line([(x, 0), (x + 260, 260)], fill=(70, 130, 200), width=6)
    draw.text((120, 70), "TRU 123", font=ImageFont.load_default(size=120), fill=(250, 250, 250))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85)

    with patch.object(ocr.settings, "ocr_engine", "rapidocr"):
        blocks = ocr.extract_text(buf.getvalue())
    assert blocks, "expected at least one reading"
    assert ocr.normalize_key(blocks[0].text) == "TRU123"


class TestWarmUp:
    def test_loads_rapidocr_when_it_is_the_engine(self):
        with patch.object(ocr, "_engines", return_value=["rapidocr"]), \
             patch.object(ocr, "rapid_boxes", return_value=[]) as boxes:
            ocr.warm_up()
        boxes.assert_called_once()

    def test_skipped_for_tesseract(self):
        with patch.object(ocr, "_engines", return_value=["tesseract"]), \
             patch.object(ocr, "rapid_boxes") as boxes:
            ocr.warm_up()
        boxes.assert_not_called()

    def test_failure_is_logged_not_raised(self):
        with patch.object(ocr, "_engines", return_value=["rapidocr"]), \
             patch.object(ocr, "rapid_boxes", side_effect=RuntimeError("no model")):
            ocr.warm_up()  # must not raise
