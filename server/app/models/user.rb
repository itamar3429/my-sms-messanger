class User
  include Mongoid::Document
  include Mongoid::Timestamps

  devise :database_authenticatable, :registerable, :validatable

  has_many :messages

  field :email, type: String, default: ""
  field :encrypted_password, type: String, default: ""

  index({ email: 1 }, unique: true)
end
