"""Varsha's "Preview on me" try-on service on Modal (FASHN VTON 1.5, Apache-2.0).

Deploy:   modal deploy tryon_service.py
Secret:   modal secret create varsha-tryon TRYON_TOKEN=<long random string>
          (put the same value in the web app's .env.local as MODAL_TRYON_TOKEN)

POST <url>
JSON body:  {"token": <TRYON_TOKEN>, "person": <base64 jpg/png>, "garment": <base64>, "category": "tops"|"bottoms"|"one-pieces",
             "garment_photo_type": "flat-lay"|"model", "segmentation_free": bool, "num_timesteps": int}
Response:   {"image": <base64 png>, "seconds": float}
"""
import base64
import io
import os
import time

import modal

WEIGHTS = "/weights"

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "libgl1", "libglib2.0-0")
    .run_commands(
        "git clone --depth 1 https://github.com/fashn-AI/fashn-vton-1.5.git /opt/fashn",
        "cd /opt/fashn && pip install -e .",
        "pip install fastapi[standard]",
        # Bake all weights into the image so cold starts don't download 2 GB.
        f"cd /opt/fashn && python scripts/download_weights.py --weights-dir {WEIGHTS}",
        "python -c \"from fashn_human_parser import FashnHumanParser; FashnHumanParser(device='cpu')\"",
    )
)

app = modal.App("varsha-tryon", image=image)


def _decode(b64: str):
    from PIL import Image

    if "," in b64[:100]:  # allow data: URIs
        b64 = b64.split(",", 1)[1]
    return Image.open(io.BytesIO(base64.b64decode(b64))).convert("RGB")


@app.cls(
    gpu="L4",
    scaledown_window=int(os.environ.get("TRYON_WARM_SECONDS", "120")),  # stay warm briefly so the next preview is fast
    timeout=600,
    secrets=[modal.Secret.from_name("varsha-tryon")],
)
class TryOn:
    @modal.enter()
    def load(self):
        from fashn_vton import TryOnPipeline

        self.pipeline = TryOnPipeline(weights_dir=WEIGHTS)

    @modal.fastapi_endpoint(method="POST")
    def tryon(self, item: dict):
        from fastapi import HTTPException

        raise_if_unauthorized(item)
        t0 = time.time()
        category = item.get("category", "tops")
        if category not in ("tops", "bottoms", "one-pieces"):
            raise HTTPException(status_code=400, detail="bad category")
        result = self.pipeline(
            person_image=_decode(item["person"]),
            garment_image=_decode(item["garment"]),
            category=category,
            garment_photo_type=item.get("garment_photo_type", "flat-lay"),
            num_timesteps=int(item.get("num_timesteps", 30)),
            guidance_scale=float(item.get("guidance_scale", 1.5)),
            seed=int(item.get("seed", 42)),
            segmentation_free=bool(item.get("segmentation_free", True)),
        )
        buf = io.BytesIO()
        result.images[0].save(buf, format="PNG")
        return {"image": base64.b64encode(buf.getvalue()).decode(), "seconds": round(time.time() - t0, 1)}


def raise_if_unauthorized(item: dict):
    """The web app sends its token in the JSON body ("token") - simple and works with any HTTP client."""
    from fastapi import HTTPException

    expected = os.environ.get("TRYON_TOKEN", "")
    if not expected or item.get("token") != expected:
        raise HTTPException(status_code=401, detail="unauthorized")
