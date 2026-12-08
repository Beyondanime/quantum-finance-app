/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Static export for GitHub Pages at https://beyondanime.github.io/quantum-finance/
  output: "export",
  basePath: "/quantum-finance",
  trailingSlash: true,
};

module.exports = nextConfig;
