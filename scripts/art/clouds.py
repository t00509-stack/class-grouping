"""產生飄動用的雲（碎形雜訊，透明背景、左右可接）：python clouds.py 輸出資料夾"""
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

rs = np.random.RandomState(21)
W, H = 2048, 560


def fbm(sx, sy):
    n = np.zeros((H, W), np.float32)
    for o in range(6):
        k = 2 ** o
        n += ndimage.gaussian_filter(rs.randn(H, W).astype(np.float32), (sy / k, sx / k), mode='wrap') * (sx * sy) ** .5 / k * .5 ** (o * .15)
    return (n - n.mean()) / n.std()


n = fbm(120, 48)
y = np.linspace(0, 1, H)[:, None]
env = np.clip(1.25 - np.abs(y - .5) * 2.7, 0, 1)
a = np.clip((n - .05 + (env - 1) * 2.4) * .7, 0, 1)
a = a * a * (3 - 2 * a)
# 光從左上來：用位移後的密度差當作明暗
sh = ndimage.shift(ndimage.gaussian_filter(a, 9), (-16, -10), mode='wrap') - ndimage.gaussian_filter(a, 9)
t = np.clip(.5 + sh * 1.6, 0, 1)[..., None]
rgb = np.array([196, 214, 226]) * t + np.array([255, 254, 249]) * (1 - t)
Image.fromarray(np.dstack([rgb, a * 245]).astype(np.uint8)).save(f'{sys.argv[1]}/clouds.webp', quality=78, method=6)
