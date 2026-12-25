import type { Emblem } from '../core/types';
import wide from '../assets/art/wide.webp';
import tall from '../assets/art/tall.webp';
import clouds from '../assets/art/clouds.webp';
import maple from '../assets/art/frame-maple.webp';
import cardFront from '../assets/art/card-front.webp';
import cardBack from '../assets/art/card-back.webp';
import jiaobei from '../assets/art/jiaobei.webp';
import badge0 from '../assets/art/badge-0.webp';
import badge1 from '../assets/art/badge-1.webp';
import badge2 from '../assets/art/badge-2.webp';
import badge3 from '../assets/art/badge-3.webp';
import badge4 from '../assets/art/badge-4.webp';
import badge5 from '../assets/art/badge-5.webp';
import medal0 from '../assets/art/medal-0.webp';
import medal1 from '../assets/art/medal-1.webp';
import medal2 from '../assets/art/medal-2.webp';
import medal3 from '../assets/art/medal-3.webp';
import medal4 from '../assets/art/medal-4.webp';
import medal5 from '../assets/art/medal-5.webp';
import medal6 from '../assets/art/medal-6.webp';
import mascot0 from '../assets/art/mascot-0.webp';
import mascot1 from '../assets/art/mascot-1.webp';
import mascot2 from '../assets/art/mascot-2.webp';
import mascot3 from '../assets/art/mascot-3.webp';
import mascot4 from '../assets/art/mascot-4.webp';
import mascot5 from '../assets/art/mascot-5.webp';

/** 用 Blender 算好的圖（產生方式見 scripts/art/） */
export const ART = { wide, tall, clouds, maple, cardFront, cardBack, jiaobei };

const byEmblem = <T>(a: T[]): Record<Emblem, T> => ({ 梅: a[0], 蘭: a[1], 竹: a[2], 菊: a[3], 松: a[4], 荷: a[5] });
export const BADGE = byEmblem([badge0, badge1, badge2, badge3, badge4, badge5]);
export const MEDAL = byEmblem([medal0, medal1, medal2, medal3, medal4, medal5]);
export const MEDAL_PLAIN = medal6;
export const MASCOT = byEmblem([mascot0, mascot1, mascot2, mascot3, mascot4, mascot5]);
