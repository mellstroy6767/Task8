/*jslint browser */

function startFeedback() {
    "use strict";

    const popup = document.querySelector("dialog");
    const form = document.querySelector("form");
    const fields = form.querySelector("fieldset");
    const inputs = fields.querySelectorAll("input, textarea");
    const status = document.getElementById("status");
    const key = "feedback-draft";

    // Адрес хранит состояние окна. «Назад» закрывает его, «Вперёд» открывает.
    function syncPopup() {
        if (window.location.hash === "#feedback") {
            if (!popup.open) {
                popup.showModal();
            }
        } else if (popup.open) {
            popup.close();
            if (!fields.disabled) {
                status.textContent = "";
            }
        }
    }

    function openPopup() {
        window.history.pushState("feedback", "", "#feedback");
        syncPopup();
    }

    function closePopup(event) {
        event.preventDefault();
        if (window.history.state === "feedback") {
            window.history.back();
        } else {
            // Ссылку с #feedback могли сразу открыть в новой вкладке.
            const address = window.location.href.split("#")[0];
            window.history.replaceState(null, "", address);
            syncPopup();
        }
    }

    // localStorage хранит строки, поэтому черновик записываем в формате JSON.
    function saveDraft() {
        status.textContent = "";
        const draft = Object.fromEntries(new FormData(form));
        try {
            window.localStorage.setItem(key, JSON.stringify(draft));
        } catch {
            status.textContent = "Браузер не разрешил сохранить черновик.";
        }
    }

    function restoreDraft() {
        try {
            const draft = JSON.parse(window.localStorage.getItem(key));
            if (!draft) {
                return;
            }
            inputs.forEach(function (field) {
                if (field.type === "checkbox") {
                    field.checked = draft.consent === "yes";
                } else {
                    field.value = draft[field.name] || "";
                }
            });
        } catch {
            status.textContent = "Не удалось восстановить черновик.";
        }
    }

    function showError(message) {
        status.className = "error";
        status.textContent = message;
    }

    async function sendFeedback(event) {
        event.preventDefault();
        if (!form.action.startsWith("https://formcarry.com/s/")) {
            showError("Проверьте адрес Formcarry в index.html.");
            return;
        }
        // Собираем данные до блокировки полей на время запроса.
        const data = new URLSearchParams(new FormData(form));
        fields.disabled = true;
        status.className = "";
        status.textContent = "Отправляем…";

        try {
            const response = await fetch(form.action, {
                body: data,
                headers: {Accept: "application/json"},
                method: "POST"
            });

            // Formcarry объясняет отказ в JSON даже при HTTP-ошибке.
            const answer = await response.json().catch(function () {
                return null;
            });
            if (!answer) {
                showError(
                    "Ответ не подтверждён (HTTP " + response.status
                    + "). Проверьте входящие в Formcarry."
                );
                return;
            }
            const code = Number(answer.code || response.status);
            if (!response.ok || code !== 200 || answer.status === "error") {
                const reason = answer.message || answer.title || "Отказ";
                if (code === 429 && reason.includes("15 seconds")) {
                    showError("Повторите отправку через 15 секунд (429).");
                } else {
                    showError("Formcarry (" + code + "): " + reason);
                }
                return;
            }
            if (!answer.code && answer.status !== "success") {
                showError("Нет подтверждения. Проверьте входящие Formcarry.");
                return;
            }
        } catch {
            showError("Нет связи с Formcarry. Проверьте сеть и блокировщики.");
            return;
        } finally {
            fields.disabled = false;
        }

        // При ошибке черновик остаётся. Очищаем его только после успеха.
        form.reset();
        status.textContent = "Спасибо! Сообщение отправлено.";
        try {
            window.localStorage.removeItem(key);
        } catch {
            status.textContent = "Отправлено. Не удалось удалить черновик.";
        }
    }

    document.getElementById("open").addEventListener("click", openPopup);
    document.getElementById("close").addEventListener("click", closePopup);
    popup.addEventListener("cancel", closePopup);
    window.addEventListener("popstate", syncPopup);
    form.addEventListener("input", saveDraft);
    form.addEventListener("submit", sendFeedback);
    restoreDraft();
    syncPopup();
}

startFeedback();
