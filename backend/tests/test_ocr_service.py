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


class TestAccents:
    def test_accented_letters_keep_their_base_letter(self):
        assert ocr.clean_text("Björk") == "BJORK"
        assert ocr.clean_text("Róisín Murphy", "text") == "ROISIN MURPHY"
        assert ocr.clean_text("Straße") == "STRASSE"

    def test_titles_keep_apostrophes_and_ampersands(self):
        assert ocr.clean_text("Don’t Stop", "text") == "DON'T STOP"
        assert ocr.clean_text("Simon & Garfunkel", "text") == "SIMON & GARFUNKEL"
        assert ocr.clean_text("Simon & Garfunkel") == "SIMON GARFUNKEL"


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

    def test_a_tilted_line_stays_one_line(self):
        # Two words on a line rising 10% left to right: their upright boxes barely
        # overlap vertically, but they sit on the same sloped midline.
        boxes = [Box("SILENT", 0.9, 0, 100, 300, 160, slope=-0.1, glyph_height=40),
                 Box("INTRODUCTION", 0.9, 320, 50, 900, 130, slope=-0.1, glyph_height=40)]
        assert len(ocr.assemble_lines(boxes)) == 1

    def test_tilted_lines_do_not_merge(self):
        # A long tilted line's upright box overlaps the next line's.
        boxes = [Box("ENDLESS ELECTRIQUE", 0.9, 0, 0, 900, 140, slope=0.1, glyph_height=50),
                 Box("VOL 1", 0.9, 300, 120, 500, 200, slope=0.1, glyph_height=50)]
        assert len(ocr.assemble_lines(boxes)) == 2

    def test_small_print_is_not_part_of_a_title_line(self):
        boxes = [Box("THEO PARRISH", 0.9, 0, 20, 500, 100), Box("REMASTERED", 0.9, 520, 55, 700, 85)]
        assert len(ocr.assemble_lines(boxes, "text")) == 2
        assert len(ocr.assemble_lines(boxes, "catno")) == 1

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


# ── Text kind (album titles, artist names) ───────────────────────────────────

class TestTextKind:
    def test_text_shape_score_ignores_catalog_shape(self):
        assert ocr.text_shape_score("THE DARK SIDE") == ocr.text_shape_score("TRU123") == 1.0
        assert ocr.text_shape_score("A") < 0.5

    def test_title_beats_a_catalog_number_of_the_same_size(self):
        per_variant = [[_reading("TRU123", 0.85), _reading("MOODYMANN", 0.9)]]
        assert ocr.rank_readings(per_variant)[0].text == "TRU123"
        assert ocr.rank_readings(per_variant, kind="text")[0].text == "MOODYMANN"

    def test_title_on_two_lines_is_also_read_joined(self):
        boxes = [Box("THE DARK SIDE", 0.9, 0, 10, 300, 50), Box("OF THE MOON", 0.9, 0, 60, 260, 100)]
        catno = {r.text for r in ocr.readings_from_boxes(boxes, image_height=120)}
        text = {r.text for r in ocr.readings_from_boxes(boxes, image_height=120, kind="text")}
        assert "THE DARK SIDE OF THE MOON" not in catno
        assert text - catno == {"THE DARK SIDE OF THE MOON"}

    def test_small_print_is_not_joined_to_the_title(self):
        boxes = [Box("MOODYMANN", 0.9, 0, 10, 300, 60), Box("ALL RIGHTS RESERVED", 0.9, 0, 80, 200, 95)]
        texts = {r.text for r in ocr.readings_from_boxes(boxes, image_height=120, kind="text")}
        assert texts == {"MOODYMANN", "ALL RIGHTS RESERVED"}

    def test_joined_title_wins_the_ranking(self):
        boxes = [Box("THE DARK SIDE", 0.9, 0, 10, 300, 50), Box("OF THE MOON", 0.9, 0, 60, 260, 100)]
        readings = ocr.readings_from_boxes(boxes, image_height=120, kind="text")
        blocks = ocr.rank_readings([readings, readings], kind="text")
        assert blocks[0].text == "THE DARK SIDE OF THE MOON"

    def test_joined_title_is_not_clutter_when_one_line_touches_the_edge(self):
        boxes = [Box("BROKEN", 0.9, 0, 0, 300, 50), Box("DEL MAR", 0.9, 0, 60, 300, 110)]
        readings = ocr.readings_from_boxes(boxes, image_height=200, kind="text")
        joined = next(r for r in readings if r.text == "BROKEN DEL MAR")
        assert joined.touches_edge is False

    def test_extract_text_passes_the_kind_through(self):
        with patch.object(ocr, "_engines", return_value=["rapidocr"]), \
             patch.object(ocr, "read_with_rapidocr", return_value=[[_reading("MOODYMANN")]]) as read:
            blocks = ocr.extract_text(_jpeg_bytes(), kind="text")
        assert read.call_args.args[1] == "text"
        assert blocks[0].text == "MOODYMANN"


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


@pytest.mark.skipif(not ocr.rapidocr_available(), reason="rapidocr_onnxruntime not installed")
def test_rapidocr_preserves_spaces_in_plain_text_after_resize():
    img = Image.new("RGB", (2400, 1200), "white")
    draw = ImageDraw.Draw(img)
    draw.text((140, 450), "ABC 1234", font=ImageFont.load_default(size=56), fill="black")
    buf = io.BytesIO()
    img.save(buf, format="PNG")

    with patch.object(ocr.settings, "ocr_engine", "rapidocr"):
        blocks = ocr.extract_text(buf.getvalue(), kind="text")
    assert blocks
    assert blocks[0].text == "ABC 1234"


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


# ── Sideways images ───────────────────────────────────────────────────────────

class TestSideways:
    def test_a_tall_image_is_read_in_the_orientation_that_reads_best(self):
        def fake_read(image, kind="catno", variants=None):
            # Only the image turned by 90° holds readable text.
            ok = image.width > image.height
            n = 1 if variants is not None and len(variants) == 1 else len(variants or ocr.RAPID_VARIANTS)
            return [[_reading("MOODYMANN", 0.95 if ok else 0.3)] for _ in range(n)]

        with patch.object(ocr, "_engines", return_value=["rapidocr"]), \
             patch.object(ocr, "read_with_rapidocr", side_effect=fake_read) as read:
            blocks = ocr.extract_text(_jpeg_bytes(size=(120, 400)), kind="text")
        assert blocks[0].text == "MOODYMANN"
        # One quick probe per orientation, then the other variants of the winner.
        assert read.call_count == 4
        assert read.call_args.args[0].width > read.call_args.args[0].height

    def test_a_wide_image_is_read_once(self):
        with patch.object(ocr, "_engines", return_value=["rapidocr"]), \
             patch.object(ocr, "read_with_rapidocr", return_value=[[_reading("TRU123")]]) as read:
            ocr.extract_text(_jpeg_bytes(size=(400, 120)))
        assert read.call_count == 1

    def test_vertical_text_boxes_are_dropped(self):
        class FakeEngine:
            def __call__(self, _array):
                return [
                    ([[0, 0], [300, 0], [300, 60], [0, 60]], "Moodymann", 0.99),
                    ([[400, 0], [440, 0], [440, 200], [400, 200]], "Stereo", 0.99),
                ], None

        with patch.object(ocr, "_get_rapid", return_value=FakeEngine()):
            boxes = ocr.rapid_boxes(Image.new("RGB", (500, 220), "white"))
        assert [b.text for b in boxes] == ["Moodymann"]
        assert boxes[0].glyph_height == 60
