class MessagesController < ApplicationController
  before_action :authenticate_user!

  def index
    messages = current_user.messages.order_by(created_at: :desc)
    messages = messages.where(phone_number: PhoneNumber.normalize(params[:phone_number])) if params[:phone_number].present?
    render json: messages
  end

  def phone_numbers
    groups = Message.collection.aggregate([
      { "$match" => { user_id: current_user.id } },
      { "$group" => { _id: "$phone_number", updated_at: { "$max" => "$updated_at" } } },
      { "$sort" => { updated_at: -1 } }
    ])
    render json: groups.map { |group| group["_id"] }
  end

  def create
    message = current_user.messages.create(message_params)
    return render json: { errors: message.errors }, status: :unprocessable_content unless message.persisted?

    twilio_message = TwilioSmsSender.new.send_sms(to: message.phone_number, body: message.body)
    message.update!(status: "sent", twilio_sid: twilio_message.sid)
    render json: message, status: :created
  rescue SmsDeliveryError => error
    message.update!(status: "failed")
    render json: { error: error.message, message: message }, status: :bad_gateway
  end

  private

  def message_params
    params.expect(message: [ :phone_number, :body ])
  end
end
