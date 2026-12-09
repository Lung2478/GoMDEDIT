"""
Generates the GoMDEDIT brand icon (gomdedit.ico and gomdedit.png)
featuring the "MD" logo centered on the primary Cement Gray (#52525b) theme background.
"""
import os
from PIL import Image, ImageDraw, ImageFont


def generate_icon(output_dir: str) -> str:
    os.makedirs(output_dir, exist_ok=True)
    # Render at 4x supersampled resolution (1024x1024) for crisp anti-aliased edges
    scale = 4
    size = 256 * scale
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Simple square box with primary Cement Gray background (#52525b)
    # and clean dark square border (#27272a), matching the navbar [MD] logo box
    pad = 16 * scale
    border_width = 10 * scale
    draw.rectangle(
        [pad, pad, size - pad, size - pad],
        fill=(82, 82, 91, 255),
        outline=(39, 39, 42, 255),
        width=border_width,
    )

    # Regular (non-bold) clean sans-serif font for "MD" logo
    font_md = None
    for font_name in ["segoeui.ttf", "arial.ttf", "calibri.ttf", "segoeuib.ttf"]:
        try:
            font_md = ImageFont.truetype(font_name, 122 * scale)
            break
        except Exception:
            continue

    if font_md:
        bbox = draw.textbbox((0, 0), "MD", font=font_md)
        tw = bbox[2] - bbox[0]
        th = bbox[3] - bbox[1]
        tx = (size - tw) // 2 - bbox[0]
        ty = (size - th) // 2 - bbox[1]
        draw.text((tx, ty), "MD", fill=(255, 255, 255, 255), font=font_md)
    else:
        draw.text((64 * scale, 88 * scale), "MD", fill=(255, 255, 255, 255))

    resample_filter = getattr(Image, "Resampling", Image).LANCZOS
    final_img = img.resize((256, 256), resample=resample_filter)

    ico_path = os.path.join(output_dir, "gomdedit.ico")
    png_path = os.path.join(output_dir, "gomdedit.png")

    final_img.save(png_path, format="PNG")
    final_img.save(
        ico_path,
        format="ICO",
        sizes=[(256, 256), (128, 128), (64, 64), (48, 48), (32, 32), (16, 16)],
    )
    return ico_path


if __name__ == "__main__":
    project_root = os.path.dirname(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    )
    out = generate_icon(os.path.join(project_root, "backend_shell"))
    print(f"Generated icon at: {out}")

