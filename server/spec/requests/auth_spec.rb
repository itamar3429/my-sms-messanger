require "rails_helper"

RSpec.describe "Auth", type: :request do
  let(:credentials) { { email: "user@example.com", password: "password123", name: "Ada Lovelace" } }

  it "registers a user" do
    post "/auth", params: { user: credentials }, as: :json

    expect(response).to have_http_status(:created)
    expect(response.parsed_body["email"]).to eq("user@example.com")
    expect(response.parsed_body["name"]).to eq("Ada Lovelace")
    expect(User.find_by(email: "user@example.com").name).to eq("Ada Lovelace")
  end

  it "rejects registration without a name" do
    post "/auth", params: { user: credentials.except(:name) }, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(User.count).to eq(0)
  end

  it "logs in, keeps the session for guarded endpoints and logs out" do
    User.create!(credentials)

    post "/auth/sign_in", params: { user: credentials.slice(:email, :password) }, as: :json
    expect(response).to have_http_status(:created)
    expect(response.parsed_body["name"]).to eq("Ada Lovelace")

    get "/auth/me"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body["email"]).to eq("user@example.com")
    expect(response.parsed_body["name"]).to eq("Ada Lovelace")

    delete "/auth/sign_out"
    expect(response).to have_http_status(:no_content)

    get "/auth/me"
    expect(response).to have_http_status(:unauthorized)
  end

  it "rejects wrong credentials" do
    User.create!(credentials)

    post "/auth/sign_in", params: { user: credentials.merge(password: "wrong").slice(:email, :password) }, as: :json

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body["error"]).to be_present
  end

  it "rejects guarded endpoints without a session" do
    get "/auth/me"

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body["error"]).to be_present
  end
end
