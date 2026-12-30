import { pipeline } from '@huggingface/transformers'
let detector
onmessage = async ({ data }) => {
  try {
    detector ??= await pipeline('zero-shot-object-detection', 'Xenova/owlvit-base-patch32', { dtype:'q8' })
    postMessage({ found: await detector(data, ['a cigarette', 'a vape', 'a handgun', 'a rifle', 'smoke'], { threshold:0.03 }) })
  } catch (e) { postMessage({ error:e.message }) }
}
