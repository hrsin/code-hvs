// The build-time renderer: real fonts, real Satori + sharp, a 1200×630 PNG.
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { renderOgPng } from '@ui/lib/og';

describe('renderOgPng', () => {
  it('renders a 1200×630 PNG with the site fonts', async () => {
    const png = await renderOgPng({
      eyebrow: '// project',
      title: 'Custom 6-Layer Mixed-Signal ECU',
      description: 'Consolidated 5+ 2-layer PCBs into one 6-layer board.',
      tags: ['STM32H753', 'CAN FD'],
      domain: 'code-hvs.com',
      name: 'Harshvardhan Singh',
    });
    const meta = await sharp(png).metadata();
    expect(meta).toMatchObject({ format: 'png', width: 1200, height: 630 });
    // The corners carry the cyan HUD brackets, the centre the dark ground.
    const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
    const px = (x: number, y: number) => [
      ...data.subarray(
        (y * info.width + x) * info.channels,
        (y * info.width + x) * info.channels + 3,
      ),
    ];
    expect(px(33, 60)).toEqual([0x22, 0xd3, 0xee]);
    expect(px(1166, 60)).toEqual([0x22, 0xd3, 0xee]);
  }, 20_000);
});
