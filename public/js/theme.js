const themeToggle = document.getElementById("themeToggle");
const themeIcon = document.getElementById("themeIcon");
const themeText = document.getElementById("themeText");

const sunIcon = `
  <circle cx="12" cy="12" r="4"/>
  <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>
`;

const moonIcon = `
  <path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6.5 6.5 0 0 0 8.268 8.268c.344-.215.825-.003.803.401"/>
`;

const savedTheme = localStorage.getItem("clinic-theme") || "dark";

document.documentElement.dataset.theme = savedTheme;

const updateThemeButton = () => {
  const isDark = document.documentElement.dataset.theme === "dark";

  themeIcon.innerHTML = isDark ? sunIcon : moonIcon;
  themeText.textContent = isDark ? "Светлая тема" : "Тёмная тема";
};

updateThemeButton();

themeToggle.addEventListener("click", () => {
  const newTheme =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";

  document.documentElement.dataset.theme = newTheme;
  localStorage.setItem("clinic-theme", newTheme);

  updateThemeButton();
});
