require "rails_helper"

RSpec.describe PhoneNumber do
  it "normalizes differently written numbers to the same E.164 format" do
    expect(PhoneNumber.normalize("+1 (877) 780-4236")).to eq("+18777804236")
    expect(PhoneNumber.normalize("+1.877.780.4236")).to eq("+18777804236")
  end

  it "returns nil for an invalid number" do
    expect(PhoneNumber.normalize("12345")).to be_nil
  end
end
