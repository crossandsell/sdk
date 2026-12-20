# Cross&Sell Store API examples

Run the same five-step integration with the Node.js SDK or by calling the [Store API](../openapi/store-v1.json) directly. Each example reads the store name, uploads two products, selects both and enables partner offers for one, counts the offers returned, and reports a sample order in TRY.

Use a dedicated test store. Orders reported in test mode incur no commission. These examples replace the store's product selection and build product URLs from its registered domain. An offer count of zero is a valid result even after the selection is saved.

Set `CROSSANDSELL_API_KEY` with your test store key, then run the command from its example folder.

| Language or tool | Folder | Command | Requirements |
| --- | --- | --- | --- |
| JavaScript (Node.js SDK) | [node-sdk](node-sdk/) | `npm install && npm start` | Node.js 18.18+ |
| cURL | [curl](curl/) | `sh run.sh` | POSIX shell, cURL 7.55+, jq 1.6+ |
| Python | [python](python/) | `python3 main.py` | Python 3.9+ |
| PHP | [php](php/) | `php main.php` | PHP 8.1+ with the cURL extension |
| Go | [go](go/) | `go run .` | Go 1.18+ |
| Java | [java](java/) | `java Main.java` | JDK 17+ |
| C# | [csharp](csharp/) | `dotnet run` | .NET 8 SDK |
| Ruby | [ruby](ruby/) | `ruby main.rb` | Ruby 2.6+ |
| Dart | [dart](dart/) | `dart run main.dart` | Dart SDK 3.0+ |

## Türkçe

Bu örnekler mağazayı kontrol eder, iki ürün gönderir, partner tekliflerini listeler ve TRY cinsinden örnek sipariş bildirir. Ürün seçiminin tamamı güncellendiği için örnekleri ayrı bir test mağazasında çalıştırın.
