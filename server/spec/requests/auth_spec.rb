require "rails_helper"

RSpec.describe "Auth", type: :request do
  let(:credentials) { { email: "user@example.com", password: "password123", name: "Ada Lovelace" } }

  it "registers a user" do
    post "/api/auth", params: { user: credentials }, as: :json

    expect(response).to have_http_status(:created)
    expect(response.parsed_body["email"]).to eq("user@example.com")
    expect(response.parsed_body["name"]).to eq("Ada Lovelace")
    expect(User.find_by(email: "user@example.com").name).to eq("Ada Lovelace")
  end

  it "sets the user's phone number from the configured Twilio number on registration" do
    stub_const("ENV", ENV.to_h.merge("TWILIO_FROM_NUMBER" => "+1 (877) 780-4236"))

    post "/api/auth", params: { user: credentials }, as: :json

    expect(User.find_by(email: "user@example.com").phone_number).to eq("+18777804236")
  end

  it "rejects registration without a name" do
    post "/api/auth", params: { user: credentials.except(:name) }, as: :json

    expect(response).to have_http_status(:unprocessable_content)
    expect(User.count).to eq(0)
  end

  it "logs in, keeps the session for guarded endpoints and logs out" do
    User.create!(credentials)

    post "/api/auth/sign_in", params: { user: credentials.slice(:email, :password) }, as: :json
    expect(response).to have_http_status(:created)
    expect(response.parsed_body["name"]).to eq("Ada Lovelace")

    get "/api/auth/me"
    expect(response).to have_http_status(:ok)
    expect(response.parsed_body["email"]).to eq("user@example.com")
    expect(response.parsed_body["name"]).to eq("Ada Lovelace")

    delete "/api/auth/sign_out"
    expect(response).to have_http_status(:no_content)

    get "/api/auth/me"
    expect(response).to have_http_status(:unauthorized)
  end

  it "gives the session cookie a 7 day expiry" do
    User.create!(credentials)

    post "/api/auth/sign_in", params: { user: credentials.slice(:email, :password) }, as: :json

    cookie = response.headers["Set-Cookie"]
    expect(cookie).to match(/_city_hive_session=.*expires=/i)
    expect(Time.httpdate(cookie[/expires=([^;]+)/i, 1])).to be_within(1.minute).of(7.days.from_now)
  end

  it "rejects wrong credentials" do
    User.create!(credentials)

    post "/api/auth/sign_in", params: { user: credentials.merge(password: "wrong").slice(:email, :password) }, as: :json

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body["error"]).to be_present
  end

  it "rejects guarded endpoints without a session" do
    get "/api/auth/me"

    expect(response).to have_http_status(:unauthorized)
    expect(response.parsed_body["error"]).to be_present
  end
end
