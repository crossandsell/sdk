(function () {
    'use strict';

    if (!window.fetch || !window.IntersectionObserver || !window.AbortController) {
        return;
    }

    function secureUrl(value) {
        if (typeof value !== 'string') {
            return null;
        }
        try {
            var url = new URL(value);
            return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
        } catch (error) {
            return null;
        }
    }

    function render(section, offers) {
        var cards = section.querySelector('.crossandsell-cards');
        var impressions = new Map();
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (!entry.isIntersecting || !impressions.has(entry.target)) {
                    return;
                }
                var url = impressions.get(entry.target);
                impressions.delete(entry.target);
                observer.unobserve(entry.target);
                fetch(url, {
                    mode: 'no-cors', credentials: 'omit', cache: 'no-store',
                    referrerPolicy: 'origin', keepalive: true
                }).catch(function () {});
            });
        });

        offers.forEach(function (offer) {
            var link = secureUrl(offer.click_url);
            var impression = secureUrl(offer.impression_url);
            if (!link || !impression || !offer.title || !offer.store_name) {
                return;
            }
            var card = document.createElement('a');
            card.href = link;
            card.rel = 'sponsored noopener';
            var image = secureUrl(offer.image_url);
            if (image) {
                var img = document.createElement('img');
                img.alt = '';
                img.loading = 'lazy';
                img.referrerPolicy = 'no-referrer';
                img.onerror = function () { img.remove(); };
                img.src = image;
                card.appendChild(img);
            }
            var title = document.createElement('span');
            title.textContent = offer.title;
            card.appendChild(title);
            var store = document.createElement('small');
            store.textContent = offer.store_name;
            card.appendChild(store);
            if (Number.isFinite(offer.price)) {
                var price = document.createElement('strong');
                price.textContent = offer.price.toLocaleString(document.documentElement.lang || undefined, {
                    minimumFractionDigits: 2, maximumFractionDigits: 2
                }) + (offer.currency ? ' ' + offer.currency : '');
                card.appendChild(price);
            }
            impressions.set(card, impression);
            cards.appendChild(card);
            observer.observe(card);
        });
        section.hidden = !impressions.size;
    }

    function load(section) {
        var url = section.getAttribute('data-crossandsell-url');
        section.removeAttribute('data-crossandsell-url');
        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, 2000);
        fetch(url, {
            mode: 'same-origin', credentials: 'same-origin', cache: 'no-store', signal: controller.signal
        }).then(function (response) {
            return response.ok ? response.json() : [];
        }).then(function (offers) {
            if (Array.isArray(offers) && offers.length && section.isConnected) {
                render(section, offers);
            }
        }).catch(function () {
            // Optional content. The product page remains usable without it.
        }).finally(function () { clearTimeout(timer); });
    }

    function init() {
        document.querySelectorAll('[data-crossandsell-url]').forEach(load);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
}());
