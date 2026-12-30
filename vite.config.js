import {defineConfig} from 'vite'
import react from '@vitejs/plugin-react'
import tw from '@tailwindcss/vite'
export default defineConfig({plugins:[react(),tw()], worker:{format:'es'}, optimizeDeps:{include:['@tensorflow/tfjs','@tensorflow-models/coco-ssd','@huggingface/transformers']}})
