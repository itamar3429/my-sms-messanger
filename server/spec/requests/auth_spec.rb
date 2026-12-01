require "rails_helper"

RSpec.describe "Auth", type: :request do
  let(:credentials) { { email: "user@example.com", password: "password123" } }

  it "registers a user" do
    post "/auth", params: { user: credentials }, as: :json

    expect(response).to have_http_status(:created)
    expect(response.parsed_body["email"]).to eq("user@example.com")
  end

  it "logs in, keeps the session for guarded endpoints and logs out" do
    User.create!(credentials)

    post "/auth/sign_in", params: { user: credentials }, as: :json
    expect(response).to have_http_status(:created)

    get "/auth/me"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body["email"]).to eq("user@example.com")

    delete "/auth/sign_out"
    expect(response).to have_http_status(:no_content)

    get "/auth/me"
    expect(response).to have_http_status(:unauthorized)
  end

  it "rejects wrong credentials" do
    User.create!(credentials)

    post "/auth/sign_in", params: { user: credentials.merge(password: "wrong") }, as: :json

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body["error"]).to be_present
  end

  it "rejects guarded endpoints without a session" do
    get "/auth/me"

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body["error"]).to be_present
  end
end
