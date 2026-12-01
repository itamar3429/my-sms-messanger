class SmsDeliveryError < StandardError
  def initialize(message = "Failed to send the SMS message")
    super
  end
end
