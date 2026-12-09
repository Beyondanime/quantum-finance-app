/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#000000",
        card: "#1C1C1E",
        card2: "#2C2C2E",
        line: "#26262A",
        muted: "#8E8E93",
        faint: "#636366",
        accent: "#00C805",
        accentdim: "#00C805",
        good: "#00C805",
        bad: "#FF5000",
      },
      fontFamily: {
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
