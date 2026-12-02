require "rails_helper"

RSpec.describe AppSecrets do
  around do |example|
    original = ENV.to_h
    example.run
  ensure
    ENV.replace(original)
  end

  it "sets ENV from the secret and keeps ENV for keys that are missing or blank" do
    ENV["APP_SECRETS_FROM_SECRET"] = "env"
    ENV["APP_SECRETS_BLANK"] = "env"
    ENV["APP_SECRETS_MISSING"] = "env"
    secret = { "APP_SECRETS_FROM_SECRET" => "secret", "APP_SECRETS_BLANK" => "" }.to_json
    client = double(get_secret_value: double(secret_string: secret))

    AppSecrets.load("app-secret", client: client)

    expect(ENV.values_at("APP_SECRETS_FROM_SECRET", "APP_SECRETS_BLANK", "APP_SECRETS_MISSING")).to eq(%w[secret env env])
  end

  it "keeps ENV when the secret cannot be loaded" do
    ENV["APP_SECRETS_FROM_SECRET"] = "env"
    client = double
    allow(client).to receive(:get_secret_value).and_raise(Aws::SecretsManager::Errors::ServiceError.new(nil, "denied"))

    expect { AppSecrets.load("app-secret", client: client) }.to output(/denied/).to_stderr

    expect(ENV["APP_SECRETS_FROM_SECRET"]).to eq("env")
  end
end
