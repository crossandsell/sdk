const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');

function execute(name, context) {
    const file = path.join(__dirname, '../js/addons/crossandsell', name + '.js');
    vm.runInNewContext(fs.readFileSync(file, 'utf8'), { ...context, window: context, URL, URLSearchParams });
}

function element() {
    return {
        isConnected: true, hidden: true, children: [], removeAttribute() {},
        appendChild(child) { this.children.push(child); }
    };
}

const tick = () => new Promise(resolve => setImmediate(resolve));
function storefront(offers) {
    const section = element(), cards = element(), calls = [];
    section.getAttribute = () => '/offers';
    section.querySelector = () => cards;
    let visible, timeout;
    execute('offers', {
        document: {
            readyState: 'complete', documentElement: { lang: 'tr' },
            querySelectorAll: () => [section], createElement: element
        },
        AbortController,
        IntersectionObserver: class {
            constructor(callback) { visible = callback; }
            observe() {}
            unobserve() {}
        },
        setTimeout(callback, delay) { timeout = { callback, delay }; },
        clearTimeout() {},
        async fetch(url, options) {
            calls.push({ url, options });
            if (offers instanceof Error) throw offers;
            return { ok: true, json: async () => offers };
        }
    });
    return { section, cards, calls, timeout, show: (entry) => visible([entry]) };
}

test('Only secure cards render. One visible card sends one impression.', async () => {
    const card = {
        title: '<b>Offer</b>', store_name: 'Store', price: 0, currency: 'TRY',
        click_url: 'https://example.com/go', impression_url: 'https://example.com/seen',
        image_url: 'javascript:alert(1)'
    };
    const view = storefront([card, { ...card, click_url: 'javascript:alert(1)' }]);
    await tick();
    assert.equal(view.section.hidden, false);
    assert.equal(view.cards.children.length, 1);
    const target = view.cards.children[0];
    assert.equal(target.href, card.click_url);
    assert.equal(target.children[0].textContent, card.title);
    assert.match(target.children[2].textContent, /TRY/);
    assert.equal(view.calls[0].options.cache, 'no-store');
    view.show({ target, isIntersecting: false });
    assert.equal(view.calls.length, 1);
    view.show({ target, isIntersecting: true });
    view.show({ target, isIntersecting: true });
    assert.equal(view.calls.length, 2);
    assert.equal(view.calls[1].url, card.impression_url);
    assert.equal(view.calls[1].options.credentials, 'omit');
});

test('Empty responses, errors and timeouts leave the block hidden', async () => {
    for (const value of [[], new Error('offline'), null]) {
        const view = storefront(value);
        assert.equal(view.timeout.delay, 2000);
        view.timeout.callback();
        assert.equal(view.calls[0].options.signal.aborted, true);
        await tick();
        assert.equal(view.section.hidden, true);
        assert.equal(view.calls.length, 1);
    }
});

test('Rate limits retry the same page before advancing. Admin actions require POST.', async () => {
    const button = { dataset: { action: 'sync', url: '/sync' } };
    const status = {}, pages = [], delays = [];
    let click;
    const root = {
        ...element(), dataset: { done: 'Sent', failed: 'Failed' }, querySelector: () => status,
        querySelectorAll: () => [button], addEventListener(name, handler) { click = handler; }
    };
    const results = [{ retry: 12 }, { ok: true, more: true, count: 100 }, { ok: true, more: false, count: 4 }];
    execute('admin', {
        document: { readyState: 'complete', querySelectorAll: () => [root], querySelector: () => ({ value: 'csrf' }) },
        setTimeout(resolve, delay) { delays.push(delay); resolve(); },
        async fetch(url, options) {
            assert.equal(options.method, 'POST');
            assert.equal(options.body.get('security_hash'), 'csrf');
            pages.push(options.body.get('page'));
            return { ok: true, json: async () => results.shift() };
        }
    });
    click({ target: { closest: () => button } });
    assert.equal(button.disabled, true);
    await tick();
    assert.deepEqual(pages, ['1', '1', '2']);
    assert.deepEqual(delays, [12000]);
    assert.equal(status.textContent, 'Sent 104');
    assert.equal(button.disabled, false);
});
