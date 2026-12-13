import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";
import animate from "tailwindcss-animate";

export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
  	extend: {
  		fontFamily: {
  			sans: ['"Inter Variable"', ...defaultTheme.fontFamily.sans],
  			display: ['"Fraunces Variable"', ...defaultTheme.fontFamily.serif]
  		},
  		colors: {
  			// Set live by the atmosphere from the weather, light and season.
  			ink: 'rgb(var(--ink) / <alpha-value>)',
  			'ink-soft': 'rgb(var(--ink-soft) / <alpha-value>)',
  			paper: 'rgb(var(--paper) / <alpha-value>)',
  			accent: 'rgb(var(--accent) / <alpha-value>)'
  		}
  	}
  },

  darkMode: "class",
  plugins: [animate],
} satisfies Config;
