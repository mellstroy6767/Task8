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

    async function sendToServer(data) {
        // Адрес берём из action: Netlify Forms или личная форма Formcarry.
        const formcarry = form.action.startsWith("https://formcarry.com/s/");
        const response = await fetch(form.action, {
            body: (
                formcarry
                ? data
                : new URLSearchParams(data)
            ),
            headers: {Accept: "application/json"},
            method: "POST"
        });
        if (formcarry && response.ok) {
            const answer = await response.json();
            return answer.code === 200;
        }
        return response.ok;
    }

    async function sendFeedback(event) {
        event.preventDefault();
        if (form.action.startsWith("file:")) {
            status.className = "error";
            status.textContent = "Для отправки подключите сервер формы.";
            return;
        }
        const data = new FormData(form);
        let sent;
        fields.disabled = true;
        status.className = "";
        status.textContent = "Отправляем…";

        try {
            sent = await sendToServer(data);
        } catch {
            sent = false;
        }
        fields.disabled = false;
        if (!sent) {
            status.className = "error";
            status.textContent = "Не удалось отправить. Попробуйте ещё раз.";
            return;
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
