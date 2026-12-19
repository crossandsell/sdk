(function () {
    'use strict';

    async function run(root, button) {
        var status = root.querySelector('[role="status"]');
        var buttons = root.querySelectorAll('button');
        var verify = button.dataset.action === 'verify';
        var page = 1, total = 0, retries = 0;
        buttons.forEach(function (item) { item.disabled = true; });
        try {
            var field = document.querySelector('input[name="security_hash"]');
            var hash = field ? field.value : Tygh.security_hash;
            if (!hash) { throw new Error(); }
            while (root.isConnected) {
                status.textContent = root.dataset.busy + ' ' + total;
                var response = await fetch(button.dataset.url, {
                    method: 'POST', mode: 'same-origin', credentials: 'same-origin',
                    body: new URLSearchParams({ security_hash: hash, page: String(page) })
                });
                if (!response.ok) { throw new Error(); }
                var result = await response.json();
                if (result.retry && retries++ < 3 && result.retry <= 86400) {
                    status.textContent = root.dataset.wait + ' ' + result.retry;
                    await new Promise(function (resolve) { setTimeout(resolve, result.retry * 1000); });
                    continue;
                }
                if (!result.ok) { throw new Error(); }
                if (verify) {
                    button.hidden = true;
                    status.textContent = root.dataset.verified;
                    break;
                }
                retries = 0;
                total += result.count;
                if (!result.more) {
                    status.textContent = root.dataset.done + ' ' + total;
                    break;
                }
                page++;
            }
        } catch (error) {
            status.textContent = verify ? root.dataset.verifyError : root.dataset.failed;
        } finally {
            buttons.forEach(function (item) { item.disabled = false; });
        }
    }

    function init() {
        document.querySelectorAll('[data-crossandsell-admin]').forEach(function (root) {
            root.removeAttribute('data-crossandsell-admin');
            root.addEventListener('click', function (event) {
                var button = event.target.closest('button[data-action]');
                if (button && !button.disabled) { run(root, button); }
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
}());
