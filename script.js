const shell = document.querySelector(".app-shell");
const promptInput = document.querySelector("#prompt");
const composer = document.querySelector(".composer");
const attachToggle = document.querySelector(".attach-toggle");
const modelSelect = document.querySelector(".model-select");
const voiceButton = document.querySelector(".voice-button");
const collapseButton = document.querySelector(".collapse-button");
const mobileMenu = document.querySelector(".mobile-menu");
const newChatButtons = document.querySelectorAll('[data-action="new-chat"], .mobile-new');
const quickActions = document.querySelectorAll(".chip");
const recentItems = document.querySelectorAll(".recent-item");

const closeFloatingMenus = () => {
  composer.dataset.attach = "closed";
  composer.dataset.model = "closed";
  attachToggle.setAttribute("aria-expanded", "false");
  modelSelect.setAttribute("aria-expanded", "false");
};

attachToggle.addEventListener("click", (event) => {
  event.stopPropagation();
  const isOpen = composer.dataset.attach === "open";
  composer.dataset.model = "closed";
  composer.dataset.attach = isOpen ? "closed" : "open";
  attachToggle.setAttribute("aria-expanded", String(!isOpen));
  modelSelect.setAttribute("aria-expanded", "false");
});

modelSelect.addEventListener("click", (event) => {
  event.stopPropagation();
  const isOpen = composer.dataset.model === "open";
  composer.dataset.attach = "closed";
  composer.dataset.model = isOpen ? "closed" : "open";
  modelSelect.setAttribute("aria-expanded", String(!isOpen));
  attachToggle.setAttribute("aria-expanded", "false");
});

document.querySelectorAll(".model-menu button").forEach((item) => {
  item.addEventListener("click", () => {
    modelSelect.querySelector("span").textContent = item.dataset.model;
    closeFloatingMenus();
  });
});

document.querySelectorAll(".attachment-menu button").forEach((item) => {
  item.addEventListener("click", () => {
    promptInput.focus();
    closeFloatingMenus();
  });
});

voiceButton.addEventListener("click", () => {
  const isActive = voiceButton.getAttribute("aria-pressed") === "true";
  voiceButton.setAttribute("aria-pressed", String(!isActive));
  voiceButton.setAttribute("aria-label", isActive ? "Start voice input" : "Stop voice input");
});

collapseButton.addEventListener("click", () => {
  const isMobile = window.matchMedia("(max-width: 720px)").matches;
  if (isMobile) {
    shell.dataset.mobileSidebar = "closed";
    return;
  }

  shell.dataset.sidebar = shell.dataset.sidebar === "collapsed" ? "open" : "collapsed";
});

mobileMenu.addEventListener("click", () => {
  shell.dataset.mobileSidebar = "open";
});

newChatButtons.forEach((button) => {
  button.addEventListener("click", () => {
    promptInput.value = "";
    promptInput.focus();
    shell.dataset.mobileSidebar = "closed";
    closeFloatingMenus();
  });
});

quickActions.forEach((button) => {
  button.addEventListener("click", () => {
    promptInput.value = button.textContent.trim();
    promptInput.focus();
  });
});

recentItems.forEach((item) => {
  item.addEventListener("click", () => {
    recentItems.forEach((recent) => recent.classList.remove("selected"));
    item.classList.add("selected");
    shell.dataset.mobileSidebar = "closed";
  });
});

document.addEventListener("click", (event) => {
  if (!composer.contains(event.target)) {
    closeFloatingMenus();
  }

  if (window.matchMedia("(max-width: 720px)").matches && !event.target.closest(".sidebar, .mobile-menu")) {
    shell.dataset.mobileSidebar = "closed";
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeFloatingMenus();
    shell.dataset.mobileSidebar = "closed";
  }
});
