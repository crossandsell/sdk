{if $addons.crossandsell.enabled == "Y" && $product.product_id && $runtime.controller == "products" && $runtime.mode == "view"}
    <section hidden data-crossandsell-url="{"crossandsell.offers?product_id=`$product.product_id`"|fn_url}" class="crossandsell-offers">
        <h2 class="ty-mainbox-title">{if $addons.crossandsell.heading}{$addons.crossandsell.heading|escape:"html" nofilter}{else}{__("crossandsell.offers")}{/if}</h2>
        <div class="crossandsell-cards"></div>
    </section>
    {literal}
    <style>
        .crossandsell-offers[hidden] { display: none; }
        .crossandsell-offers { clear: both; margin: 24px 0; overflow-wrap: anywhere; }
        .crossandsell-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 180px), 1fr)); gap: 16px; }
        .crossandsell-cards a { display: flex; flex-direction: column; min-width: 0; gap: 6px; }
        .crossandsell-cards img { width: 100%; aspect-ratio: 1; object-fit: contain; }
        .crossandsell-cards small { margin-top: auto; }
    </style>
    {/literal}
    {script src="js/addons/crossandsell/offers.js"}
{/if}
