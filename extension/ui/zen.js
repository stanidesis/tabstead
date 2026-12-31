// Zen mode on the new tab page (see setZen in newtab.js). This runs before the
// page is first drawn, so that a tab that opens in it doesn't show the rest first.
if (localStorage.getItem("tabstead.zen") === "on") document.documentElement.classList.add("zen", "zen-still");
