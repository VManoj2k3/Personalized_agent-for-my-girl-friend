# Try-on service (Modal)

Runs FASHN VTON 1.5 (Apache-2.0) on a Modal GPU for the app's **Preview on me**: fast, and no daily quota like the free Hugging Face demos. Modal's Starter plan includes $30/month of free credit; an L4 GPU costs about $0.80/hour and is only billed while a preview is being made (plus 5 idle minutes after, so the next preview is quick).

## Set up

```bash
pip install modal
modal token set --token-id <ak-...> --token-secret <as-...>
modal secret create varsha-tryon TRYON_TOKEN=<long random string>
modal deploy tryon_service.py
```

`modal deploy` prints the endpoint URL (like `https://<workspace>--varsha-tryon-tryon-tryon.modal.run`). Put it and the same random string into the web app's `app/.env.local`:

```
MODAL_TRYON_URL=https://...modal.run
MODAL_TRYON_TOKEN=<the same long random string>
```

Restart the web app. **Preview on me** then uses this service first, and falls back to the free demos and the collage if it's ever down.

## Speed

- First preview after a break: the GPU container starts and loads the model (roughly 30-90 s).
- Next previews within 5 minutes: about 10-20 s each.
- To make every preview fast all day you could keep one container warm (`min_containers=1`), but that bills ~$0.80/h continuously and would use the free credit in ~1.5 days - not recommended.
