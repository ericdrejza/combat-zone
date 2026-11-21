import { createEncounterState } from '@core/encounter/createEncounterState';
import { sampleBackgroundPixel } from '@ui/canvas/color_sampler/sampleBackgroundPixel';
import { detectBackgroundGrid } from '@ui/canvas/grid/detectBackgroundGrid';
import * as detectionPasses from '@core/movement/gridDetectionPasses';

function encounterWithWideCanvas() {
  return {
    ...createEncounterState({ id: 'media-frame', name: 'Media frame' }),
    canvasSize: { width: 900, height: 500 },
    backgroundImage: {
      source: { kind: 'url' as const, url: 'https://example.com/map.png' },
      name: 'Square map', width: 1000, height: 1000, mediaType: 'image/png',
      frame: { x: 20, y: 10, width: 800, height: 400 }
    }
  };
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('samples the canvas fill in the area outside the fitted image', async () => {
  const context = {
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([70, 80, 90, 255]) }))
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as unknown as CanvasRenderingContext2D);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const result = await sampleBackgroundPixel(svg, encounterWithWideCanvas(), { x: 600, y: 100 });
  expect(result).toBe('#46505a');
  expect(context.drawImage).not.toHaveBeenCalled();
});

it('uses fitted image dimensions and the coverage origin for detected grid coordinates', async () => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as CanvasRenderingContext2D);
  class TestImage {
    width = 1000;
    height = 1000;
    onload?: () => void;
    set src(_url: string) { queueMicrotask(() => this.onload?.()); }
  }
  vi.stubGlobal('Image', TestImage);
  const encounter = encounterWithWideCanvas();
  const detect = vi.spyOn(detectionPasses, 'detectGridAtResolutions').mockResolvedValue({
    ...encounter.grid, origin: { x: 5, y: 6 }
  });
  const detected = await detectBackgroundGrid(encounter.backgroundImage.source.url, encounter, new AbortController().signal);
  expect(detect).toHaveBeenCalledWith(expect.objectContaining({ canvasWidth: 400, canvasHeight: 400 }));
  expect(detected?.origin).toEqual({ x: 25, y: 16 });
});

it('samples the canvas fill inside a partial cell hidden by the background clip', async () => {
  const context = {
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    isPointInPath: vi.fn(() => false),
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([70, 80, 90, 255]) }))
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.stubGlobal('Path2D', class { constructor(readonly data: string) {} });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  const result = await sampleBackgroundPixel(svg, encounterWithWideCanvas(), { x: 30, y: 40 }, 'M64,64H384V384H64Z');
  expect(context.isPointInPath).toHaveBeenCalledWith(expect.any(Path2D), 30, 40, 'evenodd');
  expect(result).toBe('#46505a');
  expect(context.drawImage).not.toHaveBeenCalled();
});
