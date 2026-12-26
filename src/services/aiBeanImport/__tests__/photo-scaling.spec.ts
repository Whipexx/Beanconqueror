import { scalePhoto } from '../photo-scaling';

function createPhoto(width: number, height: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas.toDataURL('image/jpeg').split(',')[1];
}

async function getSize(base64: string): Promise<[number, number]> {
  const img = new Image();
  img.src = 'data:image/jpeg;base64,' + base64;
  await img.decode();
  return [img.width, img.height];
}

describe('scalePhoto', () => {
  it('should scale large photos down and keep the aspect ratio', async () => {
    const photo = await scalePhoto(createPhoto(3000, 4000));
    expect(await getSize(photo)).toEqual([1536, 2048]);
  });

  it('should not enlarge small photos', async () => {
    const photo = await scalePhoto(createPhoto(300, 200));
    expect(await getSize(photo)).toEqual([300, 200]);
  });
});
