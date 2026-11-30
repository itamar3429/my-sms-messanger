class HealthController < ApplicationController
  def show
    Mongoid.default_client.database.command(ping: 1)
    render json: { status: "ok", mongo: "ok" }
  rescue Mongo::Error
    render json: { status: "error", mongo: "unavailable" }, status: :service_unavailable
  end
end
