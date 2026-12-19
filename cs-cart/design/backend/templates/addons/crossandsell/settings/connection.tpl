<p>{__("crossandsell.key_help")}</p>
{if $crossandsell_store}
    <div class="control-group" data-crossandsell-admin
         data-busy="{__("crossandsell.busy")}" data-wait="{__("crossandsell.wait")}"
         data-done="{__("crossandsell.done")}" data-verified="{__("crossandsell.verified")}"
         data-failed="{__("crossandsell.sync_error")}" data-verify-error="{__("crossandsell.verify_error")}">
        <p>
            <strong>{$crossandsell_store.store_name|escape:"html" nofilter}</strong>
            · {if $crossandsell_store.mode == "live"}{__("crossandsell.live")}{else}{__("crossandsell.test")}{/if}
        </p>
        <button type="button" class="btn" data-action="sync" data-url="{"crossandsell.sync"|fn_url}">{__("crossandsell.sync")}</button>
        {if $crossandsell_store.verified}
            <span>{__("crossandsell.verified")}</span>
        {else}
            <button type="button" class="btn" data-action="verify" data-url="{"crossandsell.verify"|fn_url}">{__("crossandsell.verify")}</button>
        {/if}
        <p role="status" aria-live="polite"></p>
    </div>
    {script src="js/addons/crossandsell/admin.js"}
{/if}
