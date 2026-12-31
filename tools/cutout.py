"""把口播人像视频抠成带透明底的 WebM，给“底牌标题压在左下”这类要把东西垫到人身后的动作用。

用法（先装 rembg 和 ffmpeg）：
    pip install "rembg[cpu]"
    python tools/cutout.py content/demo/avatar.mp4 content/demo/avatar-cut.webm

做片页会自动读 content/demo/avatar-cut.webm；换了自己的口播人像后它就不再用，墙改成在人周围留空。
"""
import glob, os, subprocess, sys, tempfile
from PIL import Image
from rembg import new_session, remove

src, out = sys.argv[1], sys.argv[2]
tmp = tempfile.mkdtemp()
os.makedirs(tmp + "/in"); os.makedirs(tmp + "/out")
fps = subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", src], text=True).strip()
subprocess.check_call(["ffmpeg", "-v", "error", "-i", src, tmp + "/in/%04d.png"])
session = new_session("u2net_human_seg")
for f in sorted(glob.glob(tmp + "/in/*.png")):
    remove(Image.open(f), session=session, post_process_mask=True).save(f.replace("/in/", "/out/"))
subprocess.check_call(["ffmpeg", "-v", "error", "-y", "-framerate", fps, "-i", tmp + "/out/%04d.png", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "900k", "-g", "15", "-an", out])
print("已写", out)
