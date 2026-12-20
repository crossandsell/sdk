import java.io.IOException;
import java.math.BigDecimal;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;

class Main {
    private static final String BASE_URL = "https://api.crossandsell.com/v1";
    private static final String BAG_ID = "example-linen-bag";
    private static final String POUCH_ID = "example-canvas-pouch";
    private static final Duration TIMEOUT = Duration.ofSeconds(15);

    public static void main(String[] args) {
        var apiKey = System.getenv("CROSSANDSELL_API_KEY");
        if (apiKey == null || apiKey.isBlank()) {
            System.err.println("Set CROSSANDSELL_API_KEY to your test store API key.");
            System.exit(1);
            return;
        }
        try {
            run(apiKey);
        } catch (Exception error) {
            var message = Objects.toString(error.getMessage(), error.getClass().getSimpleName());
            System.err.println(message.replace(apiKey, "[redacted]"));
            System.exit(1);
        }
    }

    private static void run(String apiKey) throws Exception {
        var client = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();
        var store = (Map<?, ?>) request(client, apiKey, "GET", "/store", null);
        System.out.println("Store: " + Objects.toString(store.get("storeName"), "Unknown store"));
        if (!"test".equals(store.get("mode"))) {
            throw new IllegalStateException("This example requires a store in test mode.");
        }
        if (!(store.get("domain") instanceof String domain) || domain.isBlank()) {
            throw new IllegalStateException("Set your store domain in the Cross&Sell dashboard first.");
        }
        var origin = new URI("https", null, domain, -1, null, null, null);

        var upserted = (Map<?, ?>) request(client, apiKey, "PUT", "/products", """
            {"products": [
              {"id": "%1$s", "title": "Linen bag", "url": "%3$s/products/%1$s", "price": 450, "currency": "TRY"},
              {"id": "%2$s", "title": "Canvas pouch", "url": "%3$s/products/%2$s", "price": 250, "currency": "TRY"}
            ]}
            """.formatted(BAG_ID, POUCH_ID, origin));
        System.out.println("Products upserted: " + upserted.get("upserted"));

        var selection = (Map<?, ?>) request(client, apiKey, "PUT", "/products/selection", """
            {"selected_ids": ["%s", "%s"], "offer_ids": ["%s"]}
            """.formatted(BAG_ID, POUCH_ID, BAG_ID));
        System.out.printf("Products selected: %s (offers enabled: %s)%n", selection.get("selected"), selection.get("offers"));

        var query = "product_id=" + URLEncoder.encode(BAG_ID, StandardCharsets.UTF_8)
            + "&visitor=" + URLEncoder.encode("example-visitor", StandardCharsets.UTF_8);
        var offers = (List<?>) request(client, apiKey, "GET", "/offers?" + query, null);
        System.out.println("Offers found: " + offers.size());

        var order = (Map<?, ?>) request(client, apiKey, "POST", "/orders", """
            {"id": "example-order-1", "createdAt": "%s", "currency": "TRY",
             "lines": [{"productId": "%s", "quantity": 1, "unitPrice": 450}]}
            """.formatted(Instant.now(), BAG_ID));
        System.out.println("Order accepted (attributed: " + order.get("attributed") + ")");
    }

    private static Object request(HttpClient client, String apiKey, String method, String path, String payload)
        throws IOException, InterruptedException {
        var builder = HttpRequest.newBuilder(URI.create(BASE_URL + path))
            .header("Authorization", "Bearer " + apiKey)
            .header("Accept", "application/json")
            .timeout(TIMEOUT);
        if (payload == null) {
            builder.method(method, HttpRequest.BodyPublishers.noBody());
        } else {
            builder.header("Content-Type", "application/json");
            builder.method(method, HttpRequest.BodyPublishers.ofString(payload));
        }

        var response = client.send(builder.build(), HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            var message = method + " /v1" + path + ": HTTP " + response.statusCode();
            try {
                if (new Json(response.body()).read() instanceof Map<?, ?> body
                    && body.get("error") instanceof Map<?, ?> error
                    && error.get("code") instanceof String code
                    && error.get("message") instanceof String detail) {
                    message += " " + code + ": " + detail;
                }
            } catch (IllegalArgumentException ignored) {
                // Keep the HTTP status if the response has no Store API error body.
            }
            throw new IOException(message);
        }
        if (new Json(response.body()).read() instanceof Map<?, ?> body && body.containsKey("data")) {
            return body.get("data");
        }
        throw new IOException("The Store API response has no data field.");
    }

    // Java 17 has no built-in JSON reader. This reads the response without a separate library.
    private static final class Json {
        private static final Pattern NUMBER = Pattern.compile("-?(?:0|[1-9][0-9]*)(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?");
        private final String input;
        private int index;

        Json(String input) {
            this.input = input;
        }

        Object read() {
            var value = value();
            skipWhitespace();
            if (index != input.length()) throw invalid();
            return value;
        }

        private Object value() {
            skipWhitespace();
            if (index == input.length()) throw invalid();
            return switch (input.charAt(index)) {
                case '{' -> object();
                case '[' -> array();
                case '"' -> string();
                case 't' -> literal("true", true);
                case 'f' -> literal("false", false);
                case 'n' -> literal("null", null);
                default -> number();
            };
        }

        private Map<String, Object> object() {
            expect('{');
            var object = new HashMap<String, Object>();
            if (take('}')) return object;
            do {
                var key = string();
                expect(':');
                object.put(key, value());
            } while (take(','));
            expect('}');
            return object;
        }

        private List<Object> array() {
            expect('[');
            var array = new ArrayList<>();
            if (take(']')) return array;
            do {
                array.add(value());
            } while (take(','));
            expect(']');
            return array;
        }

        private String string() {
            expect('"');
            var value = new StringBuilder();
            while (index < input.length()) {
                var character = input.charAt(index++);
                if (character == '"') return value.toString();
                if (character < ' ') throw invalid();
                value.append(character == '\\' ? escape() : character);
            }
            throw invalid();
        }

        private char escape() {
            if (index == input.length()) throw invalid();
            return switch (input.charAt(index++)) {
                case '"', '\\', '/' -> input.charAt(index - 1);
                case 'b' -> '\b';
                case 'f' -> '\f';
                case 'n' -> '\n';
                case 'r' -> '\r';
                case 't' -> '\t';
                case 'u' -> unicode();
                default -> throw invalid();
            };
        }

        private char unicode() {
            if (index + 4 > input.length()) throw invalid();
            var code = Integer.parseInt(input, index, index + 4, 16);
            index += 4;
            return (char) code;
        }

        private Object literal(String token, Object value) {
            if (!input.startsWith(token, index)) throw invalid();
            index += token.length();
            return value;
        }

        private BigDecimal number() {
            var matcher = NUMBER.matcher(input).region(index, input.length());
            if (!matcher.lookingAt()) throw invalid();
            index = matcher.end();
            return new BigDecimal(matcher.group());
        }

        private void skipWhitespace() {
            while (index < input.length() && " \r\n\t".indexOf(input.charAt(index)) >= 0) index++;
        }

        private boolean take(char token) {
            skipWhitespace();
            if (index == input.length() || input.charAt(index) != token) return false;
            index++;
            return true;
        }

        private void expect(char token) {
            if (!take(token)) throw invalid();
        }

        private IllegalArgumentException invalid() {
            return new IllegalArgumentException("Invalid JSON from the Store API at character " + index + ".");
        }
    }
}
