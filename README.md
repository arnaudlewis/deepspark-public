# DeepSpark Public Beta Hub

Public distribution repository and Cloudflare Worker website for **DeepSpark**, the open-source native Apple companion and community plugin suite for [`@deepseek-ai/dsh`](https://www.npmjs.com/package/@deepseek-ai/dsh).

- **Website**: https://deepspark.app/
- **macOS DMG Downloads (Apple Silicon)**: https://github.com/arnaudlewis/deepspark-public/releases/latest
- **Support**: https://deepspark.app/support/
- **Privacy Policy**: https://deepspark.app/privacy/
- **Bug Reports & Beta Feedback**: https://github.com/arnaudlewis/deepspark-public/issues

## Deployment

Static assets under `docs/` and the `Accept-Language` root router in `worker/index.js` are deployed as a Cloudflare Worker (`wrangler.toml`) on `https://deepspark.app/`.
