require "rails_helper"

RSpec.describe "GET /health", type: :request do
  it "reports ok when mongo responds" do
    get "/health"

    expect(response).to have_http_status(:ok)
    expect(response.parsed_body).to eq("status" => "ok", "mongo" => "ok")
  end

  it "reports unavailable when mongo is unreachable" do
    allow(Mongoid.default_client.database).to receive(:command).and_raise(Mongo::Error::NoServerAvailable.new(Mongo::ServerSelector.primary, nil, "down"))

    get "/health"

    expect(response).to have_http_status(:service_unavailable)
    expect(response.parsed_body).to eq("status" => "error", "mongo" => "unavailable")
  end
end
