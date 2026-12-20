using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;

const string bagId = "example-linen-bag";
const string pouchId = "example-canvas-pouch";
const string visitorId = "example-visitor";

var apiKey = Environment.GetEnvironmentVariable("CROSSANDSELL_API_KEY");
if (string.IsNullOrWhiteSpace(apiKey))
{
    Console.Error.WriteLine("Set CROSSANDSELL_API_KEY to your test store API key.");
    return 1;
}

using var handler = new HttpClientHandler { AllowAutoRedirect = false };
using var client = new HttpClient(handler)
{
    BaseAddress = new Uri("https://api.crossandsell.com/v1/"),
    Timeout = TimeSpan.FromSeconds(15),
};
try
{
    client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", apiKey);
    client.DefaultRequestHeaders.Accept.Add(new MediaTypeWithQualityHeaderValue("application/json"));

    var store = await Request(HttpMethod.Get, "store");
    Console.WriteLine($"Store: {store.GetProperty("storeName").GetString()}");
    if (store.GetProperty("mode").GetString() != "test")
        throw new InvalidOperationException("This example requires a store in test mode.");

    var domain = store.GetProperty("domain").GetString();
    if (string.IsNullOrWhiteSpace(domain))
        throw new InvalidOperationException("Set your store domain in the Cross&Sell dashboard first.");

    var origin = new UriBuilder("https", domain).Uri.GetLeftPart(UriPartial.Authority);
    var upserted = await Request(HttpMethod.Put, "products", new
    {
        products = new[]
        {
            new { id = bagId, title = "Linen bag", url = $"{origin}/products/{bagId}", price = 450, currency = "TRY" },
            new { id = pouchId, title = "Canvas pouch", url = $"{origin}/products/{pouchId}", price = 250, currency = "TRY" },
        },
    });
    Console.WriteLine($"Products upserted: {upserted.GetProperty("upserted").GetInt32()}");

    var selection = await Request(HttpMethod.Put, "products/selection", new
    {
        selected_ids = new[] { bagId, pouchId },
        offer_ids = new[] { bagId },
    });
    Console.WriteLine($"Products selected: {selection.GetProperty("selected").GetInt32()} (offers enabled: {selection.GetProperty("offers").GetInt32()})");

    var query = $"product_id={Uri.EscapeDataString(bagId)}&visitor={Uri.EscapeDataString(visitorId)}";
    var offers = await Request(HttpMethod.Get, $"offers?{query}");
    Console.WriteLine($"Offers found: {offers.GetArrayLength()}");

    var order = await Request(HttpMethod.Post, "orders", new
    {
        id = "example-order-1",
        createdAt = DateTime.UtcNow,
        currency = "TRY",
        lines = new[] { new { productId = bagId, quantity = 1, unitPrice = 450 } },
    });
    Console.WriteLine($"Order accepted (attributed: {order.GetProperty("attributed").GetInt32()})");
    return 0;
}
catch (Exception error)
{
    Console.Error.WriteLine(error.Message.Replace(apiKey, "[redacted]", StringComparison.Ordinal));
    return 1;
}

async Task<JsonElement> Request(HttpMethod method, string path, object? payload = null)
{
    using var request = new HttpRequestMessage(method, path);
    if (payload is not null)
        request.Content = JsonContent.Create(payload);

    using var response = await client.SendAsync(request);
    var text = await response.Content.ReadAsStringAsync();
    if (!response.IsSuccessStatusCode)
    {
        var message = $"{method} /v1/{path}: HTTP {(int)response.StatusCode}";
        try
        {
            using var failure = JsonDocument.Parse(text);
            if (failure.RootElement.TryGetProperty("error", out var error))
                message += $" {error.GetProperty("code").GetString()}: {error.GetProperty("message").GetString()}";
        }
        catch (Exception error) when (error is JsonException or InvalidOperationException or KeyNotFoundException)
        {
            // Keep the HTTP status if the response has no Store API error body.
        }
        throw new HttpRequestException(message);
    }

    using var document = JsonDocument.Parse(text);
    return document.RootElement.GetProperty("data").Clone();
}
