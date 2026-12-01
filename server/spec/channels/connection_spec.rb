require "rails_helper"

RSpec.describe ApplicationCable::Connection, type: :channel do
  it "connects the signed in user" do
    user = User.create!(email: "user@example.com", password: "password123", name: "Ada Lovelace")

    connect "/cable", env: { "warden" => instance_double(Warden::Proxy, user: user) }

    expect(connection.current_user).to eq(user)
  end

  it "rejects a connection without a signed in user" do
    expect { connect "/cable", env: { "warden" => instance_double(Warden::Proxy, user: nil) } }.to have_rejected_connection
  end
end
