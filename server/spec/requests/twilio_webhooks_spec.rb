require "rails_helper"

RSpec.describe "Twilio webhooks", type: :request do
  let(:user) { User.create!(email: "user@example.com", password: "password123", name: "Ada Lovelace", phone_number: "+18777804236") }

  before { stub_const("ENV", ENV.to_h.merge("TWILIO_AUTH_TOKEN" => "test-token", "TWILIO_WEBHOOK_BASE_URL" => "https://example.test")) }

  def post_signed(path, params)
    signature = Twilio::Security::RequestValidator.new("test-token").build_signature_for("https://example.test#{path}", params)
    post path, params: params, headers: { "X-Twilio-Signature" => signature }
  end

  it "rejects unsigned requests" do
    post "/webhooks/twilio/incoming_message", params: { To: "+18777804236", From: "+14155552671", Body: "Hi" }

    expect(response).to have_http_status(:forbidden)
  end

  it "marks a sent message as delivered" do
    message = user.messages.create!(phone_number: "+14155552671", body: "Hello", status: "sent", twilio_sid: "SM123")

    expect {
      post_signed "/webhooks/twilio/message_status", { MessageSid: "SM123", MessageStatus: "delivered" }
    }.to have_broadcasted_to(user).from_channel(MessagesChannel).with(hash_including("type" => "message_update"))

    expect(response).to have_http_status(:no_content)
    expect(message.reload.status).to eq("delivered")
  end

  it "stores an incoming message for every user with the receiving number" do
    other = User.create!(email: "other@example.com", password: "password123", name: "Other", phone_number: "+1 877 780 4236")

    expect {
      post_signed "/webhooks/twilio/incoming_message", { MessageSid: "SM456", To: "+18777804236", From: "+1 (415) 555-2671", Body: "Hi" }
    }.to have_broadcasted_to(user).from_channel(MessagesChannel).with(hash_including("type" => "new_message"))

    expect(response.body).to include("<Response/>")
    [ user, other ].each do |recipient|
      expect(recipient.messages.sole).to have_attributes(phone_number: "+14155552671", body: "Hi", status: "received", twilio_sid: "SM456")
    end
  end
end
