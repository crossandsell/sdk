require 'json'
require 'net/http'
require 'time'
require 'uri'

API_URL = URI('https://api.crossandsell.com/v1')
BAG_ID = 'example-linen-bag'.freeze
POUCH_ID = 'example-canvas-pouch'.freeze

def request(http, api_key, request, payload = nil)
  request['Authorization'] = "Bearer #{api_key}"
  request['Accept'] = 'application/json'
  if payload
    request['Content-Type'] = 'application/json'
    request.body = JSON.generate(payload)
  end

  response = http.request(request)
  body = begin
    JSON.parse(response.body)
  rescue JSON::ParserError
    {}
  end
  unless response.is_a?(Net::HTTPSuccess)
    error = body['error'] if body.is_a?(Hash)
    error = {} unless error.is_a?(Hash)
    code = (error['code'] || 'unknown_error').to_s.gsub(api_key, '[redacted]')
    message = (error['message'] || 'Request failed.').to_s.gsub(api_key, '[redacted]')
    raise "HTTP #{response.code} #{code}: #{message}"
  end
  body.fetch('data')
end

api_key = ENV.fetch('CROSSANDSELL_API_KEY', '').strip
abort 'Set CROSSANDSELL_API_KEY to a key from a test-mode store.' if api_key.empty?

begin
  Net::HTTP.start(API_URL.host, API_URL.port, use_ssl: true, open_timeout: 15, read_timeout: 15) do |http|
    http.max_retries = 0
    store = request(http, api_key, Net::HTTP::Get.new('/v1/store'))
    puts "Store: #{store['storeName'] || '(unnamed)'}"
    abort 'This example requires a test-mode store.' unless store['mode'] == 'test'
    domain = store['domain']
    abort 'Set a store domain in the dashboard first.' if domain.nil? || domain.empty?

    products = request(http, api_key, Net::HTTP::Put.new('/v1/products'), {
      products: [
        { id: BAG_ID, title: 'Linen bag', url: "https://#{domain}/products/#{BAG_ID}", price: 450, currency: 'TRY' },
        { id: POUCH_ID, title: 'Canvas pouch', url: "https://#{domain}/products/#{POUCH_ID}", price: 250, currency: 'TRY' },
      ],
    })
    puts "Products upserted: #{products.fetch('upserted')}"

    selection = request(http, api_key, Net::HTTP::Put.new('/v1/products/selection'), {
      selected_ids: [BAG_ID, POUCH_ID],
      offer_ids: [BAG_ID],
    })
    puts "Products selected: #{selection.fetch('selected')} (offers enabled: #{selection.fetch('offers')})"

    query = URI.encode_www_form(product_id: BAG_ID, visitor: 'example-visitor')
    offers = request(http, api_key, Net::HTTP::Get.new("/v1/offers?#{query}"))
    puts "Offers found: #{offers.length}"

    order = request(http, api_key, Net::HTTP::Post.new('/v1/orders'), {
      id: 'example-order-1',
      createdAt: Time.now.utc.iso8601,
      currency: 'TRY',
      lines: [{ productId: BAG_ID, quantity: 1, unitPrice: 450 }],
    })
    puts "Order accepted (attributed: #{order.fetch('attributed')})"
  end
rescue RuntimeError => error
  abort error.message
rescue SocketError, SystemCallError, IOError, Timeout::Error, OpenSSL::SSL::SSLError
  abort 'Could not complete the Cross&Sell API request.'
rescue KeyError, TypeError, ArgumentError
  abort 'Unexpected response from the Cross&Sell Store API.'
end
