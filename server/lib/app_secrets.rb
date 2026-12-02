require "json"

module AppSecrets
  def self.load(secret_id, client: nil)
    return if secret_id.to_s.empty?

    client ||= Aws::SecretsManager::Client.new
    JSON.parse(client.get_secret_value(secret_id: secret_id).secret_string).each do |key, value|
      ENV[key] = value.to_s unless value.to_s.empty?
    end
  rescue StandardError => error
    warn "Could not load the app secret: #{error.message}"
  end
end
