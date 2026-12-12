import { apiRequest } from '../src/services/api';
import { extractTextFromImage } from '../src/services/ocrApi';

jest.mock('../src/services/api', () => ({ apiRequest: jest.fn() }));
jest.mock('expo-file-system', () => ({
  File: class File extends Blob {
    constructor(uri: string) {
      super(['image'], { type: 'image/jpeg' });
      this.uri = uri;
    }

    uri: string;
  },
}));

const mockApiRequest = jest.mocked(apiRequest);

describe('extractTextFromImage', () => {
  beforeEach(() => {
    mockApiRequest.mockReset();
    mockApiRequest.mockResolvedValue({ blocks: [], raw_text: '' });
  });

  it('uploads file bytes instead of a React Native uri-only part', async () => {
    const imageUri = 'file:///cache/crop.jpg';

    await extractTextFromImage(imageUri);

    const [, , init] = mockApiRequest.mock.calls[0];
    expect(init?.body).toBeInstanceOf(FormData);
    const uploaded = (init?.body as FormData).get('file');
    expect(uploaded).toBeInstanceOf(Blob);
    expect(uploaded).toHaveProperty('type', 'image/jpeg');
  });
});
