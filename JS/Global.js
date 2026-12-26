
/* ==============================
   MOVEXA - GLOBAL JAVASCRIPT
============================== */

document.addEventListener("DOMContentLoaded", () => {

    // Sayfanın yüklenme durumunu kontrol et
    document.documentElement.classList.add("page-loaded");

    // Footer yılını otomatik güncelle
    document.querySelectorAll("[data-current-year]").forEach(element => {
        element.textContent = new Date().getFullYear();
    });

    // Sayfa içi bağlantılarda yumuşak geçiş
    document.querySelectorAll('a[href^="#"]').forEach(link => {
        link.addEventListener("click", event => {
            const href = link.getAttribute("href");
            if (!href || !href.startsWith("#")) return;

            const target = document.getElementById(href.slice(1));

            if (!target) return;

            event.preventDefault();

            target.scrollIntoView({
                behavior: "smooth",
                block: "start"
            });
        });
    });

    if ("serviceWorker" in navigator && location.protocol !== "file:") {
        navigator.serviceWorker.register("/service-worker.js", {
            scope: "/"
        }).catch(error => {
            console.warn("Movexa PWA kaydı oluşturulamadı:", error);
        });
    }

});
