import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: { colors: { ink: "#182230", paper: "#f6f7fb", brand: "#635bff" }, boxShadow: { soft: "0 12px 36px rgba(25,35,55,.08)" } } },
  plugins: []
};
export default config;
