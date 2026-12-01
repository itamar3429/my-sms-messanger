class Message
  include Mongoid::Document
  include Mongoid::Timestamps

  STATUSES = %w[pending sent delivered failed received].freeze
  BODY_MAX_LENGTH = 250

  belongs_to :user

  field :phone_number, type: String
  field :body, type: String
  field :status, type: String, default: "pending"
  field :twilio_sid, type: String

  validates :phone_number, presence: { message: "is invalid" }
  validates :body, presence: true
  validates :body, length: { maximum: BODY_MAX_LENGTH }, unless: -> { status == "received" }
  validates :status, inclusion: { in: STATUSES }

  index({ user_id: 1, created_at: -1 })
  index({ user_id: 1, phone_number: 1 })

  def phone_number=(raw)
    super(PhoneNumber.normalize(raw))
  end

  def broadcast(type)
    MessagesChannel.broadcast_to(user, type: type, message: as_json)
  end
end
