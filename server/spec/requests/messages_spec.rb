require "rails_helper"

RSpec.describe "Messages", type: :request do
  let(:credentials) { { email: "user@example.com", password: "password123", name: "Ada Lovelace" } }
  let!(:user) { User.create!(credentials) }
  let(:sender) { instance_double(TwilioSmsSender) }

  before do
    allow(TwilioSmsSender).to receive(:new).and_return(sender)
    post "/api/auth/sign_in", params: { user: credentials }, as: :json
  end

  describe "POST /messages" do
    it "sends the message and stores it as sent" do
      allow(sender).to receive(:send_sms).and_return(double(sid: "SM123"))

      post "/api/messages", params: { message: { phone_number: "+1 (877) 780-4236", body: "Hello" } }, as: :json

      expect(response).to have_http_status(:created)
      expect(sender).to have_received(:send_sms).with(to: "+18777804236", body: "Hello")
      expect(user.messages.sole).to have_attributes(phone_number: "+18777804236", status: "sent", twilio_sid: "SM123")
    end

    it "rejects an invalid phone number without calling Twilio" do
      allow(sender).to receive(:send_sms)

      post "/api/messages", params: { message: { phone_number: "12345", body: "Hello" } }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(sender).not_to have_received(:send_sms)
    end

    it "rejects a message body over the length limit without calling Twilio" do
      allow(sender).to receive(:send_sms)

      post "/api/messages", params: { message: { phone_number: "+18777804236", body: "a" * (Message::BODY_MAX_LENGTH + 1) } }, as: :json

      expect(response).to have_http_status(:unprocessable_content)
      expect(sender).not_to have_received(:send_sms)
    end

    it "marks the message as failed when the SMS is not delivered" do
      allow(sender).to receive(:send_sms).and_raise(SmsDeliveryError)

      post "/api/messages", params: { message: { phone_number: "+18777804236", body: "Hello" } }, as: :json

      expect(response).to have_http_status(:bad_gateway)
      expect(response.parsed_body["error"]).to eq("Failed to send the SMS message")
      expect(response.parsed_body["message"]["status"]).to eq("failed")
      expect(user.messages.sole.status).to eq("failed")
    end
  end

  describe "GET /messages" do
    before do
      user.messages.create!(phone_number: "+18777804236", body: "First")
      user.messages.create!(phone_number: "+14155552671", body: "Second")
      User.create!(email: "other@example.com", password: "password123", name: "Other User").messages.create!(phone_number: "+18777804236", body: "Other")
    end

    it "lists only the current user's messages" do
      get "/api/messages"

      expect(response.parsed_body.pluck("body")).to contain_exactly("First", "Second")
    end

    it "filters by a differently formatted phone number" do
      get "/api/messages", params: { phone_number: "+1 (877) 780-4236" }

      expect(response.parsed_body.pluck("body")).to eq([ "First" ])
    end

    it "lists the distinct phone numbers the current user contacted, most recent first" do
      user.messages.create!(phone_number: "+18777804236", body: "Third", updated_at: 1.minute.from_now)

      get "/api/messages/phone_numbers"

      expect(response.parsed_body).to eq([ "+18777804236", "+14155552671" ])
    end
  end

  it "rejects requests without a session" do
    delete "/api/auth/sign_out"

    get "/api/messages"

    expect(response).to have_http_status(:unauthorized)
  end
end
