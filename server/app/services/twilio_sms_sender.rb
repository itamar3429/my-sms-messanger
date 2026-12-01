class TwilioSmsSender
  def initialize
    @client = Twilio::REST::Client.new(ENV.fetch("TWILIO_ACCOUNT_SID"), ENV.fetch("TWILIO_AUTH_TOKEN"))
    @from = ENV.fetch("TWILIO_FROM_NUMBER")
  end

  def send_sms(to:, body:)
    @client.messages.create(from: @from, to: to, body: body)
  end
end
