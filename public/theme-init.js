try {
    const preference = localStorage.getItem("score-viewer-theme");
    if (preference === "light" || preference === "dark") {
        document.documentElement.dataset.theme = preference;
    }
} catch {
    // Without browser storage, CSS still follows the system setting.
}
