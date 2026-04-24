import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: "#3B82F6",
        success: "#10B981",
        warning: "#F97316",
        info: "#8B5CF6",
        task: {
          dependent: "#e0e0e0",
          open: "#e0f7fa",
          "in-progress": "#fff9c4",
          completed: "#dcedc8",
          "pending-approval": "#f3e5f5",
        },
      },
    },
  },
  plugins: [],
};

export default config;
