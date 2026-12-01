class TwilioSmsSender
  def initialize
    @client = Twilio::REST::Client.new(ENV.fetch("TWILIO_ACCOUNT_SID"), ENV.fetch("TWILIO_AUTH_TOKEN"))
    @from = ENV.fetch("TWILIO_FROM_NUMBER")
  end

  def send_sms(to:, body:)
    @client.messages.create(from: @from, to: to, body: body)
  rescue Twilio::REST::TwilioError => error
    Rails.logger.error("Twilio failed to send an SMS: #{error.message}")
    raise SmsDeliveryError
  end
end
