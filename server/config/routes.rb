Rails.application.routes.draw do
  # Define your application routes per the DSL in https://guides.rubyonrails.org/routing.html

  # Reveal health status on /up that returns 200 if the app boots with no exceptions, otherwise 500.
  # Can be used by load balancers and uptime monitors to verify that the app is live.
  get "up" => "rails/health#show", as: :rails_health_check
  scope "api" do
    get "health" => "health#show"

    devise_for :users, path: "auth", defaults: { format: :json }
    get "auth/me" => "users#show", defaults: { format: :json }

    resources :messages, only: [ :index, :create ], defaults: { format: :json } do
      get :phone_numbers, on: :collection
    end
  end

  scope "webhooks/twilio", controller: "twilio_webhooks", as: "twilio" do
    post :message_status
    post :incoming_message
  end

  # Defines the root path route ("/")
  # root "posts#index"
end
