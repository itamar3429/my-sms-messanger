require "rails_helper"

RSpec.describe User do
  let(:attrs) { { email: "user@example.com", password: "password123", name: "Ada Lovelace" } }

  it "normalizes a phone number to E.164" do
    user = User.create!(attrs.merge(phone_number: "+1 (877) 780-4236"))

    expect(user.phone_number).to eq("+18777804236")
  end

  it "rejects an invalid phone number" do
    user = User.new(attrs.merge(phone_number: "12345"))

    expect(user).not_to be_valid
    expect(user.errors[:phone_number]).to be_present
  end

  it "allows a missing phone number" do
    stub_const("ENV", ENV.to_h.merge("TWILIO_FROM_NUMBER" => ""))

    expect(User.create!(attrs).phone_number).to be_nil
  end
end
