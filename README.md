# VGG-16 & VGG-19 Complete 3D Architecture Explorer

Interactive 3D visualizer built with React, Three.js, React Three Fiber, and TypeScript to explore **VGG-16** (16 weight layers) and **VGG-19** (19 weight layers), inspect every layer's internal components (`3×3` Kernel, Zero Padding, Bias, ReLU, MaxPool, Flatten, FC, Softmax), and watch real feature extraction on `cat.avif`.

## How to Run on Another PC

### Prerequisites
- **Node.js 18+** (includes `npm`)

### Setup & Run
```bash
# 1. Clone the repository (or pull latest changes)
git clone <your-github-repo-url>
cd VGG16-3D-Visualizer

# 2. Install dependencies (required the first time on a new PC)
npm install

# 3. Start the dev server
npm run dev
```

Then open **http://localhost:5173/** in your browser.
